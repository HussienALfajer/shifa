/// Where the patient stands in signing in (board `A11bStart`).
enum SignInStep {
  /// Types the number.
  phone,

  /// Sends the code from WhatsApp.
  code,

  /// Shows a code to reception.
  counter,

  /// Reception confirmed the number.
  confirmed,

  /// The account exists: the holder's birth year.
  birthYear,

  /// No year is left: only reception opens the account.
  reception,

  /// The number is new to its owner.
  newNumber,

  /// Shows reception a code and an identity paper.
  identity,

  /// Reception alone confirmed the number, which has an account: a day passes
  /// before it opens (ADR-0069).
  opening,

  /// The account is open.
  done,
}

/// Why no code can be had now.
enum SignInTrouble {
  /// Too many codes were asked for.
  tooMany,

  /// WhatsApp at our side is off.
  down,
}
