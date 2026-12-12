# Preflight Day 21

Backend Spring Boot 3.5.16, Maven Wrapper 3.9.11, target Java 21. JVM máy thử 25.0.1. Flyway/JPA do Spring Boot quản lý. PostgreSQL embedded 14.19. Baseline `mvnw.cmd -o test` thành công 31/31. Tham chiếu [kiến trúc](../ARCHITECTURE.md), [hợp đồng API](../API_REFERENCE.md) và [event Day 18](../day-18/02-realtime-event-contract.md). Day 16 nằm ở worktree riêng. Desktop 1.0.0 sử dụng cookie cùng cơ chế CSRF của Web. Device REST dùng header riêng; JWT và MQTT thuộc thiết kế tương lai.
