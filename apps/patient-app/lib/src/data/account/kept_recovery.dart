import 'package:flutter/foundation.dart';
import 'package:patient_app/src/data/account/phone_proof.dart';
import 'package:patient_app/src/data/store/patient_store.dart';
import 'package:patient_app/src/data/store/store_part.dart';

/// An older account that was asked for on this phone. When it is still open on
/// another phone it opens here a day later (OD-296), so what was asked for
/// outlives the screen and the app.
@immutable
class KeptRecovery {
  /// The recovery [id], its [code] for reception and when it [opensAt].
  const new({required this.id, required this.code, this.opensAt});

  /// Its id at the server.
  final String id;

  /// What reception reads.
  final CounterCode code;

  /// Reception agreed: when the account opens here, in UTC.
  final DateTime? opensAt;

  static const _part = AccountPart();
  static const _kind = 'recovery';
  static const _id = 'mine';

  /// A day of waiting, a day to open it, and the code's own minutes.
  static const _life = Duration(hours: 49);

  /// What [store] keeps, or null when nothing is or it is long over.
  static Future<KeptRecovery?> of(PatientStore store, DateTime now) async {
    final doc = await store.doc(_part, _kind, _id);
    if (doc == null) return null;
    if (now.difference(doc.savedAt) > _life) {
      await forget(store);
      return null;
    }
    final body = doc.body;
    return switch (body) {
      {
        'id': final String id,
        'code': final String code,
        'qr': final String qr,
        'expiresAt': final String expiresAt,
      } =>
        KeptRecovery(
          id: id,
          code: CounterCode(
            code: code,
            qr: qr,
            expiresAt: DateTime.parse(expiresAt),
          ),
          opensAt: DateTime.tryParse('${body['opensAt']}'),
        ),
      _ => null,
    };
  }

  /// Nothing is awaited any more.
  static Future<void> forget(PatientStore store) =>
      store.removeDoc(_part, _kind, _id);

  /// Keeps it in [store].
  Future<void> keep(PatientStore store) => store.putDoc(_part, _kind, _id, {
    'id': id,
    'code': code.code,
    'qr': code.qr,
    'expiresAt': code.expiresAt.toIso8601String(),
    'opensAt': opensAt?.toIso8601String(),
  });

  /// The same, once reception agreed.
  KeptRecovery opening(DateTime at) =>
      KeptRecovery(id: id, code: code, opensAt: at);
}
