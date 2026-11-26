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

  // CLUE 1: Jika existing ditemukan di penyimpanan idempotency:
  // - Cek dulu apakah fingerprint-nya BERBEDA (!==). Jika beda, tolak dengan { code: 'IDEMPOTENCY_CONFLICT' }
  // - Jika statusnya 'completed' (dan fingerprint pasti sama), kembalikan existing.result
  if (existing) {
    if (existing.fingerprint !== fingerprint) {
      return { code: "IDEMPOTENCY_CONFLICT" };
    }
    if (existing.status === "completed") {
      return existing.result;
    }
  }

  const claim = ports.idempotency.reserve(scope, idempotencyKey, fingerprint);
  const seatResult = ports.seat.tryReserve(classId);

  const saved = ports.enrollment.save({ studentId, classId, term });

  const result = { code: "OK", enrollmentId: saved.id };
  ports.idempotency.complete(claim.token, result);
  return result;
}
