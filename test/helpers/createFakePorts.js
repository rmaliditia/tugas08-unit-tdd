export function createFakePorts({ initialSeats = 1, failOnSave = false } = {}) {
  const idempotencyStore = new Map();
  const enrollments = [];
  let seatsLeft = initialSeats;

  // Spy pencatat jumlah panggilan
  const calls = {
    seatTryReserve: 0,
    seatRelease: 0,
    enrollmentSave: 0,
  };

  const ports = {
    idempotency: {
      find(scope, key) {
        return idempotencyStore.get(`${scope}:${key}`) ?? null;
      },
      reserve(scope, key, fingerprint) {
        const compositeKey = `${scope}:${key}`;
        if (idempotencyStore.has(compositeKey)) return { status: "conflict" };
        const token = compositeKey;
        idempotencyStore.set(compositeKey, {
          status: "pending",
          fingerprint,
          result: null,
        });
        return { status: "reserved", token };
      },
      complete(token, result) {
        const entry = idempotencyStore.get(token);
        if (entry) {
          idempotencyStore.set(token, {
            ...entry,
            status: "completed",
            result,
          });
        }
      },
      abort(token) {
        idempotencyStore.delete(token);
      },
    },

    seat: {
      tryReserve(classId) {
        calls.seatTryReserve++;
        // CLUE 1: Jika seatsLeft <= 0, kembalikan { status: 'full' }
        // Jika masih ada, kurangi seatsLeft sebanyak 1 (seatsLeft--), lalu kembalikan { status: 'reserved', reservation: { classId } }
        if (seatsLeft <= 0) {
          return { status: "full" };
        } else {
          seatsLeft--;
          return { status: "reserved", reservation: { classId } };
        }
      },
      release(reservation) {
        calls.seatRelease++;
        // CLUE 2: Tambahkan kembali seatsLeft sebanyak 1 (seatsLeft++)
        seatsLeft++;
      },
    },

    enrollment: {
      save(record) {
        calls.enrollmentSave++;
        if (failOnSave) {
          throw new Error("SIMULATED_SAVE_ERROR");
        }
        // CLUE 3: Buat object baru { id: `ENR-${enrollments.length + 1}`, ...record }
        // Simpan ke array enrollments pakai enrollments.push(...), lalu return object tersebut
        const saved = { id: `ENR-${enrollments.length + 1}`, ...record };
        enrollments.push(saved);
        return saved;
      },
    },
  };

  return {
    ports,
    calls,
    getSeatsLeft: () => seatsLeft,
    getEnrollments: () => [...enrollments],
  };
}
