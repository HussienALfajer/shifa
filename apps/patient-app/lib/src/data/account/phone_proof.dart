import 'package:api_client_dart/api_client_dart.dart' as api;
import 'package:flutter/foundation.dart';
import 'package:patient_app/src/data/store/patient_store.dart';

/// How the proof of a phone stands.
enum ProofState {
  /// The message did not come yet.
  waiting,

  /// WhatsApp hides the number behind a user name.
  hiddenNumber,

  /// The message came from another number.
  wrongSender,

  /// The ten minutes are over.
  expired,

  /// The number is proven.
  verified;

  /// From the server's.
  static ProofState of(api.PhoneProofState state) => switch (state) {
    api.PhoneProofState.waiting => ProofState.waiting,
    api.PhoneProofState.hiddenNumber => ProofState.hiddenNumber,
    api.PhoneProofState.wrongSender => ProofState.wrongSender,
    api.PhoneProofState.expired => ProofState.expired,
    api.PhoneProofState.verified => ProofState.verified,
  };
}

/// A code to send from the phone that is being proven.
@immutable
class PhoneCode {
  /// The proof [id].
  const new({
    required this.id,
    required this.code,
    required this.phrase,
    required this.platformPhone,
    required this.expiresAt,
  });

  /// From the server's model; the code comes in the first answer alone.
  factory of(api.PhoneProof proof) => PhoneCode(
    id: proof.id,
    code: proof.code ?? '',
    phrase: proof.phrase,
    platformPhone: proof.platformPhone,
    expiresAt: proof.expiresAt.toUtc(),
  );

  /// As [toJson] kept it.
  factory fromJson(Json json) => PhoneCode(
    id: json['id']! as String,
    code: json['code']! as String,
    phrase: json['phrase']! as String,
    platformPhone: json['platformPhone']! as String,
    expiresAt: DateTime.parse(json['expiresAt']! as String),
  );

  /// Asked for by it.
  final String id;

  /// «K7M4PX».
  final String code;

  /// What the message says before the code.
  final String phrase;

  /// Where the message goes.
  final String platformPhone;

  /// When the code ends, in UTC.
  final DateTime expiresAt;

  /// The whole message.
  String get message => '$phrase $code';

  /// Opens WhatsApp with the message written.
  Uri get whatsApp => Uri.https(
    'wa.me',
    '/${platformPhone.replaceAll(RegExp('[^0-9]'), '')}',
    {'text': message},
  );

  /// To go on after the app was stopped behind WhatsApp.
  Json toJson() => {
    'id': id,
    'code': code,
    'phrase': phrase,
    'platformPhone': platformPhone,
    'expiresAt': expiresAt.toIso8601String(),
  };
}

/// A code reception scans or types, once.
@immutable
class CounterCode {
  /// The [code] and its [qr].
  const new({required this.code, required this.qr, required this.expiresAt});

  /// From the server's model.
  factory of(api.ReceptionCode code) => CounterCode(
    code: code.code,
    qr: code.qr,
    expiresAt: code.expiresAt.toUtc(),
  );

  /// What reception types.
  final String code;

  /// What its camera reads.
  final String qr;

  /// When it ends, in UTC.
  final DateTime expiresAt;

  /// The code in two groups, to be read out.
  String get spaced {
    final half = (code.length / 2).ceil();
    return '${code.substring(0, half)}\u00a0${code.substring(half)}'.trim();
  }
}
