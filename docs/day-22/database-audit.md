# Audit PostgreSQL

V1 có PK UUID, FK RESTRICT, unique UID, unique device code và partial unique OPEN theo RFID/owner. `parking_sessions` không có slot_id; slot và phiên là hai nguồn dữ liệu khác nhau. Test JDBC xác nhận V1 chấp nhận CLOSED thiếu exit_at vì PostgreSQL CHECK chỉ từ chối FALSE. V2 yêu cầu các field closure hiện diện, giữ kiểm tra thứ tự timestamp và enum do V1 quy định. Hibernate validate kiểm tra mapping, không bao phủ toàn bộ check/index hoặc drift trên một DB ngoài test.
