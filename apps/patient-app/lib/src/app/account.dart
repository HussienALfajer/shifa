import 'package:api_client_dart/api_client_dart.dart' as api;
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:patient_app/src/api/answers.dart';
import 'package:patient_app/src/api/app_error.dart';
import 'package:patient_app/src/app/app_gate.dart';
import 'package:patient_app/src/app/cached.dart';
import 'package:patient_app/src/app/providers.dart';
import 'package:patient_app/src/app/session.dart';
import 'package:patient_app/src/data/account/account.dart';
import 'package:patient_app/src/data/account/account_repository.dart';
import 'package:patient_app/src/data/account/privacy_text.dart';
import 'package:patient_app/src/data/store/patient_store.dart';

/// The account's own requests.
final accountRepositoryProvider = Provider<AccountRepository>(
  (ref) => AccountRepository(ref.watch(shifaApiProvider).core),
);

/// The account open on this phone; kept on it.
final accountProvider = NotifierProvider<AccountNotifier, Loaded<Account>>(
  AccountNotifier.new,
);

/// See [accountProvider].
class AccountNotifier extends CachedNotifier<Account> {
  @override
  String get kind => 'session';

  // The one thing that answers while the account is being deleted: the day.
  @override
  bool get whileLeaving => true;

  @override
  Future<Json> ask() => ref.read(accountRepositoryProvider).session();

  @override
  Account read(Json json) => Account.of(api.PatientSession.fromJson(json));

  /// Agrees to the privacy text [version].
  Future<void> agree(int version) async =>
      await change(() => ref.read(accountRepositoryProvider).agree(version));

  /// Keeps the account that was being deleted.
  Future<void> restore() async {
    await change(ref.read(accountRepositoryProvider).restore);
    if (!ref.mounted) return;
    ref.read(sessionProvider.notifier).restored();
  }

  /// Ends the session at the server when it answers, and here in any case:
  /// without a connection the patient still leaves this phone.
  Future<void> signOut() async {
    final repository = ref.read(accountRepositoryProvider);
    final gate = ref.read(appGateProvider.notifier);
    try {
      await repository.endSession();
    } on AppError catch (error) {
      if (error is! SessionError) {
        // It is told once it answers.
        await ref.read(sessionProvider.notifier).endLater();
      }
    }
    await gate.signOut();
  }
}

/// The privacy text in force; kept, to be read again without a connection.
final privacyProvider =
    NotifierProvider<PrivacyNotifier, Loaded<PrivacyTextNow>>(
      PrivacyNotifier.new,
    );

/// See [privacyProvider].
class PrivacyNotifier extends CachedNotifier<PrivacyTextNow> {
  @override
  String get kind => 'privacy';

  @override
  bool get personal => false;

  @override
  Future<Json> ask() async => plainJson(
    await answerOf(ref.read(shifaApiProvider).core.publicPrivacy()),
  );

  @override
  PrivacyTextNow read(Json json) =>
      PrivacyTextNow.of(api.PrivacyText.fromJson(json));
}

/// In the store's meta: the account's whole number, which the server answers
/// masked.
const ownPhoneName = 'own_phone';

/// The account's number as this phone knows it: typed here when the account
/// was opened; null when it was not.
final ownPhoneProvider = FutureProvider<String?>((ref) async {
  ref.watch(accountProvider.select((account) => account.value?.phoneMasked));
  final store = ref.watch(appGateProvider.select((state) => state.store));
  final phone = await store?.meta(ownPhoneName);
  return phone == null || phone.isEmpty ? null : phone;
});
