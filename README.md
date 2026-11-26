# Tugas 08 — Unit Testing & TDD (Idempotent KRS Enrollment)

Implementasi logika pendaftaran kelas (_enrollment_) KRS yang bersifat **idempoten** menggunakan Node.js (ESM) dan _built-in test runner_ (`node:test` & `node:assert/strict`) dengan pendekatan **Test-Driven Development (Red–Green–Refactor)**.

## Struktur Proyek

```text
tugas08-unit-tdd/
├── src/
│   └── submitEnrollment.js        # Logika utama enrollment idempoten
├── test/
│   ├── helpers/
│   │   └── createFakePorts.js     # In-memory Test Doubles (Fake, Stub, Spy)
│   └── submitEnrollment.test.js   # 12 skenario pengujian unit (UT01–UT12)
├── package.json
└── README.md
```
