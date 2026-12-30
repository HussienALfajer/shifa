import 'dart:convert';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:patient_app/src/api/app_error.dart';
import 'package:patient_app/src/app/account.dart';
import 'package:patient_app/src/app/app_gate.dart';
import 'package:patient_app/src/app/appointments.dart';
import 'package:patient_app/src/app/cached.dart';
import 'package:patient_app/src/app/devices.dart';
import 'package:patient_app/src/app/family.dart';
import 'package:patient_app/src/app/health.dart';
import 'package:patient_app/src/app/inbox.dart';
import 'package:patient_app/src/app/opened_paper.dart';
import 'package:patient_app/src/app/papers.dart';
import 'package:patient_app/src/data/account/phone_proof.dart';
import 'package:patient_app/src/data/store/patient_store.dart';

/// The proof of the account's own number that is under way, kept because
/// Android may stop the app while the patient is in WhatsApp.
extension KeptSessionProof on Ref {
  static const _name = 'session_proof';

  /// The code that was given last; null when it was gone on with.
  Future<PhoneCode?> keptProof() async {
    try {
      final kept = await read(appGateProvider).store?.meta(_name);
      if (kept == null || kept.isEmpty) return null;
      return PhoneCode.fromJson(jsonDecode(kept) as Json);
    } on Object {
      // Kept by a version that wrote it otherwise, or the store just closed.
      return null;
    }
  }

  /// Keeps [code]; null once the number is proven.
  Future<void> keepProof(PhoneCode? code) async {
    try {
      await read(appGateProvider).store
          ?.setMeta(_name, code == null ? '' : jsonEncode(code.toJson()));
    } on Object {
      // The store just closed: the proof goes on while the page is open.
    }
  }

  /// The proof of [code] is over; one that was asked for since stays.
  Future<void> forgetProof(PhoneCode code) async {
    if ((await keptProof())?.id == code.id && mounted) await keepProof(null);
  }

  /// The session reaches every clinic from now on: what was read while it
  /// reached one of them is asked for again.
  void numberProven() {
    keepProof(null).ignore();
    read(accountProvider.notifier).again().ignore();
    read(homeProvider.notifier).again().ignore();
    read(appointmentsProvider.notifier).again().ignore();
    read(familyProvider.notifier).again().ignore();
    read(papersProvider.notifier).again().ignore();
    read(inboxProvider.notifier).again().ignore();
    invalidate(foundChartsProvider);
    invalidate(openedPaperProvider);
    invalidate(healthProvider);
    invalidate(devicesProvider);
  }
}

/// Asks about a proof whose message was sent and whose answer never came here:
/// once and whenever the app comes back, where the patient is told that only
/// one clinic is seen.
final FutureProvider<void> unfinishedProofProvider = FutureProvider.autoDispose(
  (ref) async {
    ref.watch(resumedProvider);
    final code = await ref.keptProof();
    if (code == null || !ref.mounted) return;
    try {
      final proof = await ref
          .read(accountRepositoryProvider)
          .sessionProof(code.id);
      if (!ref.mounted) return;
      if (proof == ProofState.verified) ref.numberProven();
      if (proof == ProofState.expired) await ref.forgetProof(code);
    } on AppError {
      // Asked again on the page itself.
    }
  },
);
