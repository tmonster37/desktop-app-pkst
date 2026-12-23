package vn.parking.users;

import java.time.Clock;
import java.util.*;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.parking.audit.AuditService;
import vn.parking.auth.Actor;
import vn.parking.common.*;
import vn.parking.model.*;

@Service
public class UserService {
  private final Store db;
  private final PasswordEncoder passwords;
  private final AuditService audit;
  private final Clock clock;

  public UserService(Store db, PasswordEncoder passwords, AuditService audit, Clock clock) {
    this.db = db;
    this.passwords = passwords;
    this.audit = audit;
    this.clock = clock;
  }

  public static Map<String, Object> view(User u) {
    List<String> plates =
        u.licensePlates == null
            ? List.of()
            : u.licensePlates.stream().map(p -> p.plateNumber).toList();
    return Util.map(
        "id",
        u.id,
        "username",
        u.username,
        "fullName",
        u.fullName,
        "phone",
        u.phone,
        "role",
        u.role,
        "status",
        u.status,
        "licensePlates",
        plates,
        "createdAt",
        u.createdAt);
  }

  @Transactional
  public Map<String, Object> create(
      String username, String password, String name, String phone, UUID actor) {
    return create(username, password, name, phone, null, actor);
  }

  @Transactional
  public Map<String, Object> create(
      String username,
      String password,
      String name,
      String phone,
      List<String> licensePlates,
      UUID actor) {
    username = Util.username(username);
    Util.password(password);
    boolean phoneRequired = actor == null;
    String normalizedPhone = profile(name, phone, phoneRequired);
    List<String> normalizedPlates = Util.licensePlates(licensePlates, false);
    db.advisory("username:" + username);
    if (db.one(User.class, "where e.username=?1", username).isPresent())
      throw Problem.conflict("USERNAME_TAKEN");
    User u = new User();
    u.username = username;
    u.passwordHash = passwords.encode(password);
    u.fullName = name.strip();
    u.phone = normalizedPhone;
    u.role = "USER";
    u.status = "ACTIVE";
    for (String plate : normalizedPlates) {
      UserLicensePlate lp = new UserLicensePlate();
      lp.user = u;
      lp.plateNumber = plate;
      u.licensePlates.add(lp);
    }
    db.add(u);
    audit.record(
        actor,
        actor == null ? "USER_REGISTERED" : "USER_CREATED",
        "USER",
        u.id,
        null,
        view(u),
        null);
    return view(u);
  }

  @Transactional
  public Map<String, Object> update(
      UUID id, String name, String phone, String status, Actor actor) {
    return update(id, name, phone, status, null, actor);
  }

  @Transactional
  public Map<String, Object> update(
      UUID id,
      String name,
      String phone,
      String status,
      List<String> licensePlates,
      Actor actor) {
    User u = db.lock(User.class, id);
    if (!id.equals(actor.id()) && (!actor.admin() || !u.role.equals("USER")))
      throw Problem.missing();
    String normalizedPhone = profile(name, phone, false);
    var before = view(u);
    u.fullName = name.strip();
    u.phone = normalizedPhone;
    if (status != null) {
      if (!actor.admin() || !u.role.equals("USER"))
        throw new Problem(403, "FORBIDDEN", "Không được đổi trạng thái ADMIN");
      Util.choice(status, "ACTIVE", "DISABLED");
      u.status = status;
    }
    if (licensePlates != null) {
      syncPlates(u, Util.licensePlates(licensePlates, false));
    }
    audit.record(actor.id(), "USER_UPDATED", "USER", id, before, view(u), null);
    return view(u);
  }

  @Transactional(readOnly = true)
  public Map<String, Object> searchMyLicensePlates(Actor actor, String search) {
    if (search != null && search.length() > 100) throw Problem.bad("Từ khóa quá dài");
    String trimmed = search == null ? "" : search.strip().toLowerCase(Locale.ROOT);
    List<UserLicensePlate> rows =
        trimmed.isEmpty()
            ? db.list(
                UserLicensePlate.class,
                "where e.user.id=?1 order by e.createdAt desc, e.id desc",
                actor.id())
            : db.list(
                UserLicensePlate.class,
                "where e.user.id=?1 and locate(?2, lower(e.plateNumber))>0 order by e.createdAt"
                    + " desc, e.id desc",
                actor.id(),
                trimmed);
    List<Map<String, Object>> items =
        rows.stream()
            .map(
                p ->
                    Util.map(
                        "id",
                        p.id,
                        "plateNumber",
                        p.plateNumber,
                        "createdAt",
                        p.createdAt))
            .toList();
    long totalCount = db.count(UserLicensePlate.class, "where e.user.id=?1", actor.id());
    return Util.map(
        "items",
        items,
        "totalElements",
        items.size(),
        "totalCount",
        totalCount,
        "hasActiveCard",
        hasActiveCard(actor.id()));
  }

  public boolean hasActiveCard(UUID userId) {
    return db.count(
            Card.class,
            "where e.ownerId=?1 and e.status='ENABLED' and e.expiresAt is not null and"
                + " e.expiresAt>?2",
            userId,
            clock.instant())
        > 0;
  }

  @Transactional
  public Map<String, Object> addMyLicensePlate(Actor actor, String rawPlate) {
    String plate = Util.licensePlate(rawPlate);
    User u = db.lock(User.class, actor.id());
    if (u.licensePlates.stream().anyMatch(p -> p.plateNumber.equals(plate)))
      throw Problem.conflict("LICENSE_PLATE_EXISTS");
    if (u.licensePlates.size() >= 20) throw Problem.bad("Tối đa 20 biển số xe");
    var before = view(u);
    UserLicensePlate lp = new UserLicensePlate();
    lp.user = u;
    lp.plateNumber = plate;
    u.licensePlates.add(lp);
    db.flush();
    audit.record(actor.id(), "LICENSE_PLATE_ADDED", "USER", u.id, before, view(u), null);
    return Util.map("id", lp.id, "plateNumber", lp.plateNumber, "createdAt", lp.createdAt);
  }

  @Transactional
  public void removeMyLicensePlate(Actor actor, UUID plateId) {
    User u = db.lock(User.class, actor.id());
    UserLicensePlate target =
        u.licensePlates.stream()
            .filter(p -> p.id.equals(plateId))
            .findFirst()
            .orElseThrow(Problem::missing);
    if (u.licensePlates.size() <= 1 && hasActiveCard(u.id)) {
      throw new Problem(
          409,
          "ACTIVE_CARD_REQUIRES_LICENSE_PLATE",
          "Thẻ vẫn còn thời hạn nên danh sách biển số xe không được để trống (cần ít nhất 1 biển số xe)");
    }
    var before = view(u);
    u.licensePlates.remove(target);
    db.flush();
    audit.record(actor.id(), "LICENSE_PLATE_REMOVED", "USER", u.id, before, view(u), null);
  }

  public void addPlatesToLockedUser(User u, List<String> plates) {
    Set<String> existing = new HashSet<>();
    for (UserLicensePlate p : u.licensePlates) existing.add(p.plateNumber);
    for (String plate : plates) {
      if (existing.add(plate)) {
        if (u.licensePlates.size() >= 20) throw Problem.bad("Tối đa 20 biển số xe");
        UserLicensePlate lp = new UserLicensePlate();
        lp.user = u;
        lp.plateNumber = plate;
        u.licensePlates.add(lp);
      }
    }
    db.flush();
  }

  private void syncPlates(User u, List<String> target) {
    if (target.isEmpty() && hasActiveCard(u.id)) {
      throw new Problem(
          409,
          "ACTIVE_CARD_REQUIRES_LICENSE_PLATE",
          "Thẻ vẫn còn thời hạn nên danh sách biển số xe không được để trống (cần ít nhất 1 biển số xe)");
    }
    Set<String> targetSet = new LinkedHashSet<>(target);
    boolean removed = u.licensePlates.removeIf(p -> !targetSet.contains(p.plateNumber));
    if (removed) db.flush();
    Set<String> existing = new HashSet<>();
    for (UserLicensePlate p : u.licensePlates) existing.add(p.plateNumber);
    for (String plate : targetSet) {
      if (!existing.contains(plate)) {
        UserLicensePlate lp = new UserLicensePlate();
        lp.user = u;
        lp.plateNumber = plate;
        u.licensePlates.add(lp);
      }
    }
    db.flush();
  }

  @Transactional
  public void password(Actor actor, String old, String next) {
    Util.password(next);
    User u = db.lock(User.class, actor.id());
    if (!passwords.matches(old, u.passwordHash))
      throw new Problem(400, "CURRENT_PASSWORD_INVALID", "Mật khẩu hiện tại không đúng");
    u.passwordHash = passwords.encode(next);
    audit.record(actor.id(), "PASSWORD_CHANGED", "USER", u.id, null, null, null);
  }

  private static String profile(String name, String phone, boolean phoneRequired) {
    if (name == null || name.isBlank() || name.length() > 100)
      throw Problem.bad("Họ tên hoặc số điện thoại không hợp lệ");
    if (phoneRequired) return Util.phone(phone, true);
    if (phone != null && phone.length() > 20)
      throw Problem.bad("Họ tên hoặc số điện thoại không hợp lệ");
    return phone == null || phone.isBlank() ? null : phone.strip();
  }
}
