# Kết quả Day 20.1

| Lệnh tại desktop | Exit | Kết quả |
|---|---:|---|
| npm ci --offline --no-audit --no-fund | 0 | Restore lockfile |
| npm run build | 0 | Typecheck và bundle production |
| npm run lint -- --quiet | 0 | Không lỗi ESLint. Lần đầu lỗi hook destructure rỗng đã sửa, warning CRLF baseline vẫn có |
| npm run test:api | 0 | 12/12 |
| npm run test:unit | 0 | 32/32 |
| npm run test:e2e:mock với output day201-focused | 1 | Stale PASS, polling lần đầu thiếu cập nhật |
| npm run test:e2e:mock với output day201-full | 1 | 8/9. Stale và reconnect PASS, ca Entry/Exit chưa thấy trạng thái CLOSED |
| npm run test:e2e:mock với output day201-final | 0 | 9/9 |
| npm run test:e2e:mock với bộ lọc stale, Entry/Exit và reconnect | 0 | 3/3, xác minh lặp riêng các ca đã sửa |
| npm audit --omit=dev --audit-level=high | 0 | 0 cảnh báo |
| npm audit --json | 1 | 1 High và 11 Moderate |
| Windows packaging | — | NOT TESTED trong Day 20.1. Không đổi Desktop runtime, dependency hoặc artifact Day 20 |

**Nghiệm thu PARTIALLY COMPLETED.** Stale, polling, reconnect và toàn bộ fixture đã qua. Remediation High đang BLOCKED bởi upgrade dependency major và kiểm tra tương thích chưa được phê duyệt. [Điều kiện phát hành](remaining-release-blockers.md)
