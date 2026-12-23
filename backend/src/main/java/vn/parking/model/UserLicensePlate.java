package vn.parking.model;

import jakarta.persistence.*;

@Entity
@Table(name = "user_license_plates")
public class UserLicensePlate extends BaseEntity {
  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(name = "user_id", nullable = false)
  public User user;

  @Column(name = "plate_number", nullable = false, length = 32)
  public String plateNumber;
}
