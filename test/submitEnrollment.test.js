import { test } from "node:test";
import assert from "node:assert/strict";
import { submitEnrollment } from "../src/submitEnrollment.js";
import { createFakePorts } from "./helpers/createFakePorts.js";

test("UT07 - Panjang key 15 ditolak dengan INVALID_KEY tanpa mutasi", () => {
  // CLUE 1: Buat string sepanjang 15 karakter, misalnya memakai 'a'.repeat(15)

  const keyPendek = "a".repeat(15);

  // CLUE 2: Panggil fungsi submitEnrollment dengan data contoh dari soal
  // (studentId: 'MHS001', classId: 'KLS001', term: '2026-GANJIL', idempotencyKey: keyPendek)
  const hasil = submitEnrollment(
    {
      studentId: "MHS001",
      classId: "KLS001",
      term: "2026-GANJIL",
      idempotencyKey: keyPendek,
    },
    {},
  );

  // CLUE 3: Gunakan assert.equal(...) untuk mengecek bahwa hasil.code bernilai 'INVALID_KEY'
  /* isi di sini */
  assert.equal(hasil?.code, "INVALID_KEY");
});

test("UT01 - Key baru, kursi ada, satu enrollment berhasil", () => {
  // CLUE 1: Siapkan fixture bersih dari createFakePorts dengan 1 kursi awal
  const fake = createFakePorts({
    initialSeats: 1,
  }); /* panggil createFakePorts({ initialSeats: 1 }) */

  // CLUE 2: Panggil submitEnrollment dengan key valid 16 karakter ('abcdefghijklmnop')
  // dan masukkan fake.ports sebagai parameter kedua
  const hasil = submitEnrollment(
    {
      studentId: "MHS001",
      classId: "KLS001",
      term: "2026-GANJIL",
      idempotencyKey: "abcdefghijklmnop",
    },
    fake.ports,
  );

  // CLUE 3: Cek 4 hal ini:
  // - hasil?.code harus 'OK'
  // - hasil?.enrollmentId harus 'ENR-1'
  // - sisa kursi (fake.getSeatsLeft()) harus berkurang menjadi 0
  // - jumlah data enrollment (fake.getEnrollments().length) harus 1
  assert.equal(hasil?.code, "OK");
  assert.equal(hasil?.enrollmentId, "ENR-1");
  assert.equal(fake.getSeatsLeft(), 0);
  assert.equal(fake.getEnrollments().length, 1);
});

// --------------- //

test("UT02 - Replay key dan payload sama mengembalikan hasil pertama tanpa efek tambahan", () => {
  // Siapkan 2 kursi supaya terlihat kalau panggilan kedua kebablasan mengambil kursi lagi
  const fake = createFakePorts({ initialSeats: 2 });

  const payload = {
    studentId: "MHS001",
    classId: "KLS001",
    term: "2026-GANJIL",
    idempotencyKey: "abcdefghijklmnop",
  };

  // CLUE 1: Panggil submitEnrollment pertama kali dan simpan ke variabel hasil1
  const hasil1 = submitEnrollment(payload, fake.ports);

  // CLUE 2: Panggil submitEnrollment kedua kali dengan payload & fake.ports yang sama, simpan ke hasil2
  const hasil2 = submitEnrollment(payload, fake.ports);

  // CLUE 3: Lengkapi assertion untuk memastikan tidak ada efek ganda pada panggilan kedua:
  assert.equal(hasil2?.code, "OK");
  assert.equal(hasil2?.enrollmentId, hasil1.enrollmentId); // Harus tetap 'ENR-1', bukan 'ENR-2'
  assert.equal(fake.getSeatsLeft(), 1 /* sisa kursi harus tetap berapa? */);
  assert.equal(
    fake.getEnrollments().length,
    1 /* jumlah enrollment harus tetap berapa? */,
  );
  assert.equal(
    fake.calls.seatTryReserve,
    1 /* fungsi pesan kursi harus dipanggil berapa kali? */,
  );
  assert.equal(
    fake.calls.enrollmentSave,
    1 /* fungsi simpan enrollment harus dipanggil berapa kali? */,
  );
});

test("UT03 - Key sama dengan payload berbeda ditolak dengan IDEMPOTENCY_CONFLICT", () => {
  const fake = createFakePorts({ initialSeats: 2 });

  // Pendaftaran pertama ke KLS001 (berhasil)
  submitEnrollment(
    {
      studentId: "MHS001",
      classId: "KLS001",
      term: "2026-GANJIL",
      idempotencyKey: "abcdefghijklmnop",
    },
    fake.ports,
  );

  // CLUE 1: Panggil submitEnrollment lagi dengan idempotencyKey sama ('abcdefghijklmnop'),
  // tetapi ubah classId menjadi 'KLS002', lalu simpan ke variabel hasilKonflik
  const hasilKonflik = submitEnrollment(
    {
      studentId: "MHS001",
      classId: "KLS002",
      term: "2026-GANJIL",
      idempotencyKey: "abcdefghijklmnop",
    },
    fake.ports,
  );

  // CLUE 2: Pastikan hasilKonflik?.code bernilai 'IDEMPOTENCY_CONFLICT',
  // sisa kursi tetap 1, dan jumlah enrollment tetap 1
  assert.equal(hasilKonflik?.code, "IDEMPOTENCY_CONFLICT");
  assert.equal(fake.getSeatsLeft(), 1);
  assert.equal(fake.getEnrollments().length, 1);
});

test("UT04 - Kelas penuh ditolak dengan CLASS_FULL tanpa menyimpan enrollment", () => {
  // CLUE 1: Siapkan fake ports dengan kursi awal 0 (penuh)
  const fake = createFakePorts({ initialSeats: 0 });

  const hasil = submitEnrollment(
    {
      studentId: "MHS001",
      classId: "KLS001",
      term: "2026-GANJIL",
      idempotencyKey: "abcdefghijklmnop",
    },
    fake.ports,
  );

  // CLUE 2: Pastikan hasil?.code adalah 'CLASS_FULL', kursi tetap 0, dan enrollmentSave tidak dipanggil
  assert.equal(hasil?.code, "CLASS_FULL");
  assert.equal(fake.getSeatsLeft(), 0);
  assert.equal(fake.calls.enrollmentSave, 0);
});

test("UT05 - Gagal simpan mengembalikan SAVE_FAILED dan me-rollback kursi", () => {
  // CLUE 1: Siapkan fake ports dengan 1 kursi awal dan simulasi gagal simpan (failOnSave: true)
  const fake = createFakePorts({ initialSeats: 1, failOnSave: true });

  const hasil = submitEnrollment(
    {
      studentId: "MHS001",
      classId: "KLS001",
      term: "2026-GANJIL",
      idempotencyKey: "abcdefghijklmnop",
    },
    fake.ports,
  );

  // CLUE 2: Pastikan hasil?.code adalah 'SAVE_FAILED', kursi kembali jadi 1 (rollback),
  // seatRelease dipanggil 1 kali, dan data enrollment tetap kosong
  assert.equal(hasil?.code, "SAVE_FAILED");
  assert.equal(fake.getSeatsLeft(), 1);
  assert.equal(fake.calls.seatRelease, 1);
  assert.equal(fake.getEnrollments().length, 0);
});

test("UT06 - Request duplikat saat transaksi masih pending ditolak dengan IN_PROGRESS", () => {
  const fake = createFakePorts({ initialSeats: 2 });
  const payload = {
    studentId: "MHS001",
    classId: "KLS001",
    term: "2026-GANJIL",
    idempotencyKey: "abcdefghijklmnop",
  };

  // CLUE 1: Simulasikan transaksi pertama masih berstatus 'pending' (sedang berjalan)
  const fingerprint = JSON.stringify({
    studentId: payload.studentId,
    classId: payload.classId,
    term: payload.term,
  });
  fake.ports.idempotency.reserve(
    "MHS001:2026-GANJIL",
    payload.idempotencyKey,
    fingerprint,
  );

  // CLUE 2: Kirim request kedua dengan key dan payload sama saat status masih pending
  const hasil = submitEnrollment(payload, fake.ports);

  // CLUE 3: Pastikan hasil?.code adalah 'IN_PROGRESS' dan tidak ada kursi yang dipesan ulang
  assert.equal(hasil?.code, "IN_PROGRESS");
  assert.equal(fake.getSeatsLeft(), 2);
  assert.equal(fake.calls.seatTryReserve, 0);
});

test("UT08 - Panjang key 65 (melebihi batas) ditolak dengan INVALID_KEY tanpa mutasi", () => {
  const fake = createFakePorts({ initialSeats: 1 });

  // CLUE 1: Buat string sepanjang 65 karakter (batas maksimal adalah 64)
  const keyKepanjangan = "a".repeat(65);

  const hasil = submitEnrollment(
    {
      studentId: "MHS001",
      classId: "KLS001",
      term: "2026-GANJIL",
      idempotencyKey: keyKepanjangan,
    },
    fake.ports,
  );

  // CLUE 2: Pastikan ditolak dengan INVALID_KEY dan tidak memanggil seatTryReserve maupun enrollmentSave
  assert.equal(hasil?.code, "INVALID_KEY");
  assert.equal(fake.calls.seatTryReserve, 0);
  assert.equal(fake.calls.enrollmentSave, 0);
});

test("UT09 - Batas inklusif panjang key 16 dan 64 karakter diterima (OK)", () => {
  const fake = createFakePorts({ initialSeats: 2 });

  // CLUE 1: Uji batas bawah inklusif (tepat 16 karakter)
  const hasil16 = submitEnrollment(
    {
      studentId: "MHS001",
      classId: "KLS001",
      term: "2026-GANJIL",
      idempotencyKey: "a".repeat(16),
    },
    fake.ports,
  );

  // CLUE 2: Uji batas atas inklusif (tepat 64 karakter)
  const hasil64 = submitEnrollment(
    {
      studentId: "MHS002",
      classId: "KLS001",
      term: "2026-GANJIL",
      idempotencyKey: "b".repeat(64),
    },
    fake.ports,
  );

  assert.equal(hasil16?.code, "OK");
  assert.equal(hasil64?.code, "OK");
  assert.equal(fake.getSeatsLeft(), 0);
});

test("UT10 - Key bukan string (null atau number) ditolak dengan INVALID_KEY tanpa mutasi", () => {
  const fake = createFakePorts({ initialSeats: 1 });

  // CLUE 1: Uji idempotencyKey bernilai null dan angka 16 digit
  const hasilNull = submitEnrollment(
    {
      studentId: "MHS001",
      classId: "KLS001",
      term: "2026-GANJIL",
      idempotencyKey: null,
    },
    fake.ports,
  );

  const hasilAngka = submitEnrollment(
    {
      studentId: "MHS001",
      classId: "KLS001",
      term: "2026-GANJIL",
      idempotencyKey: 1234567890123456,
    },
    fake.ports,
  );

  // CLUE 2: Keduanya wajib ditolak dengan INVALID_KEY tanpa menyentuh port kursi
  assert.equal(hasilNull?.code, "INVALID_KEY");
  assert.equal(hasilAngka?.code, "INVALID_KEY");
  assert.equal(fake.calls.seatTryReserve, 0);
});

test("UT11 - Key sama dipakai mahasiswa berbeda (scope terpisah) tetap berhasil", () => {
  const fake = createFakePorts({ initialSeats: 2 });
  const sharedKey = "shared-key-16-chars";

  // CLUE 1: MHS001 mendaftar menggunakan sharedKey
  const hasilMhs1 = submitEnrollment(
    {
      studentId: "MHS001",
      classId: "KLS001",
      term: "2026-GANJIL",
      idempotencyKey: sharedKey,
    },
    fake.ports,
  );

  // CLUE 2: MHS002 mendaftar menggunakan sharedKey yang sama (scope berbeda karena studentId beda)
  const hasilMhs2 = submitEnrollment(
    {
      studentId: "MHS002",
      classId: "KLS001",
      term: "2026-GANJIL",
      idempotencyKey: sharedKey,
    },
    fake.ports,
  );

  assert.equal(hasilMhs1?.code, "OK");
  assert.equal(hasilMhs1?.enrollmentId, "ENR-1");
  assert.equal(hasilMhs2?.code, "OK");
  assert.equal(hasilMhs2?.enrollmentId, "ENR-2");
  assert.equal(fake.getSeatsLeft(), 0);
});

test("UT12 - Replay dengan urutan properti objek berbeda tetap dianggap payload sama", () => {
  const fake = createFakePorts({ initialSeats: 2 });

  // CLUE 1: Request pertama dengan urutan properti standar
  const hasil1 = submitEnrollment(
    {
      studentId: "MHS001",
      classId: "KLS001",
      term: "2026-GANJIL",
      idempotencyKey: "abcdefghijklmnop",
    },
    fake.ports,
  );

  // CLUE 2: Request kedua dengan nilai sama persis tetapi urutan properti objek diacak
  const hasil2 = submitEnrollment(
    {
      term: "2026-GANJIL",
      idempotencyKey: "abcdefghijklmnop",
      classId: "KLS001",
      studentId: "MHS001",
    },
    fake.ports,
  );

  // CLUE 3: Harus dianggap replay sah (OK, ENR-1), bukan IDEMPOTENCY_CONFLICT
  assert.equal(hasil2?.code, "OK");
  assert.equal(hasil2?.enrollmentId, hasil1.enrollmentId);
  assert.equal(fake.calls.enrollmentSave, 1);
});
