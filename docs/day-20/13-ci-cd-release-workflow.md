# CI Windows candidate

[Workflow](../../.github/workflows/desktop-windows-package.yml) chạy thủ công trên windows-latest, quyền contents read. Gate npm audit High trước khi install/build, sau đó lint, unit, API, Windows x64 NSIS/Portable và xác minh ASAR/checksum. Khi qua, upload artifact nội bộ Actions. Workflow không chạy release chính thức và không ký. Kiểm nghiệm GitHub Actions là NOT TESTED trong lượt local.
