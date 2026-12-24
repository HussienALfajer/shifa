/// Tells the time. What needs the time takes one of these, so a test can stop
/// the clock.
typedef Now = DateTime Function();

/// The phone's clock, in UTC.
DateTime systemNow() => DateTime.now().toUtc();
