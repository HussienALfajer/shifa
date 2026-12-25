import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:patient_app/src/app/app_gate.dart';
import 'package:patient_app/src/app/family.dart';
import 'package:patient_app/src/app/gate_state.dart';
import 'package:patient_app/src/app/routes.dart';
import 'package:patient_app/src/app/session.dart';

/// Where the patient goes once they are signed in and known: the home, or the
/// booking they had begun (criterion 57).
final afterSignInProvider = NotifierProvider<AfterSignIn, String>(
  AfterSignIn.new,
);

/// See [afterSignInProvider].
class AfterSignIn extends Notifier<String> {
  @override
  String build() {
    ref.watch(sessionsEndedProvider);
    return Routes.home;
  }

  /// Goes on at [location]; at the home without one.
  void goOnAt(String? location) => state = location ?? Routes.home;
}

/// What decides which screens open: the gate, the session, and whether the
/// account knows its holder.
@immutable
class Entry {
  /// Behind [gate], in [session].
  const new({
    required this.gate,
    this.session = SessionState.unknown,
    this.unnamed = false,
  });

  /// What stands in front of the app.
  final Gate gate;

  /// Whether an account is open.
  final SessionState session;

  /// Whether the account has no holder yet.
  final bool unnamed;

  @override
  bool operator ==(Object other) =>
      other is Entry &&
      other.gate == gate &&
      other.session == session &&
      other.unnamed == unnamed;

  @override
  int get hashCode => Object.hash(gate, session, unnamed);

  /// Where a patient at [location] is sent instead; null to stay. Only behind
  /// an open gate.
  String? redirect(String location) {
    bool under(Iterable<String> places) => places.any(
      (place) => location == place || location.startsWith('$place/'),
    );
    if (under(Routes.always)) return null;
    switch (session) {
      case SessionState.unknown:
        return null;
      case SessionState.guest:
        return under(Routes.ofGuests) ? null : Routes.welcome;
      case SessionState.leaving:
        return location == Routes.restore ? null : Routes.restore;
      case SessionState.open:
        // It leaves by itself, once the patient has read it.
        if (location == Routes.signIn) return null;
        final starting = under(const [Routes.me, Routes.recover]);
        if (unnamed) return starting ? null : Routes.me;
        if (location == Routes.welcome ||
            location == Routes.restore ||
            location == Routes.startPrivacy) {
          return Routes.home;
        }
        return null;
    }
  }
}

/// See [Entry].
final entryProvider = Provider<Entry>((ref) {
  final family = ref.watch(familyProvider.select((family) => family.value));
  return Entry(
    gate: ref.watch(appGateProvider.select((state) => state.gate)),
    session: ref.watch(sessionProvider),
    unnamed: family != null && family.holder == null,
  );
});
