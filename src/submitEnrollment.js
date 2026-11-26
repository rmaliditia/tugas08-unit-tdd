function isValidKey(key) {
  return typeof key === "string" && key.length >= 16 && key.length <= 64;
}

function createFingerprint({ studentId, classId, term }) {
  return JSON.stringify({ studentId, classId, term });
}

export function submitEnrollment(
  { studentId, classId, term, idempotencyKey },
  ports,
) {
  if (!isValidKey(idempotencyKey)) {
    return { code: "INVALID_KEY" };
  }

  const scope = `${studentId}:${term}`;
  const fingerprint = createFingerprint({ studentId, classId, term });

  const existing = ports.idempotency.find(scope, idempotencyKey);

  // CLUE 1: Cek status key yang sudah tercatat di penyimpanan idempotency
  if (existing) {
    if (existing.fingerprint !== fingerprint) {
      return { code: "IDEMPOTENCY_CONFLICT" };
    }
    if (existing.status === "completed") {
      return existing.result;
    }
    if (existing.status === "pending") {
      return { code: "IN_PROGRESS" };
    }
  }

  const claim = ports.idempotency.reserve(scope, idempotencyKey, fingerprint);
  if (claim.status === "conflict") {
    return { code: "IN_PROGRESS" };
  }

  // CLUE 2: Cek hasil pemesanan kursi; jika penuh, batalkan claim idempotency dan kembalikan CLASS_FULL
  const seatResult = ports.seat.tryReserve(classId);
  if (seatResult.status !== "reserved") {
    ports.idempotency.abort(claim.token);
    return { code: "CLASS_FULL" };
  }

  // CLUE 3: Bungkus proses simpan dalam try-catch agar jika gagal, kursi di-release (rollback)
  // dan claim idempotency dibatalkan (abort) sebelum mengembalikan SAVE_FAILED
  try {
    const saved = ports.enrollment.save({ studentId, classId, term });
    const result = { code: "OK", enrollmentId: saved.id };
    ports.idempotency.complete(claim.token, result);
    return result;
  } catch {
    ports.seat.release(seatResult.reservation);
    ports.idempotency.abort(claim.token);
    return { code: "SAVE_FAILED" };
  }
}
