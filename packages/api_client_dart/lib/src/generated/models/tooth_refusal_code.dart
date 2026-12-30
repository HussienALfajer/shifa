// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

@JsonEnum()
enum ToothRefusalCode {
  @JsonValue('stale_tooth')
  staleTooth('stale_tooth'),
  @JsonValue('would_end')
  wouldEnd('would_end'),
  @JsonValue('impossible')
  impossible('impossible'),
  @JsonValue('missing_reason')
  missingReason('missing_reason'),
  @JsonValue('future_date')
  futureDate('future_date'),
  @JsonValue('already_ended')
  alreadyEnded('already_ended'),
  @JsonValue('earlier_refused')
  earlierRefused('earlier_refused'),
  @JsonValue('earlier_missing')
  earlierMissing('earlier_missing'),
  @JsonValue('visit_signed')
  visitSigned('visit_signed'),
  @JsonValue('forbidden')
  forbidden('forbidden'),
  @JsonValue('command_id_taken')
  commandIdTaken('command_id_taken'),
  @JsonValue('unknown_diagnosis')
  unknownDiagnosis('unknown_diagnosis'),
  @JsonValue('needs_charge')
  needsCharge('needs_charge'),
  @JsonValue('needs_consent_answer')
  needsConsentAnswer('needs_consent_answer');

  const ToothRefusalCode(this.json);

  final String? json;
  String toJson() {
    final value = json;
    if (value == null) {
      throw StateError(
        'Cannot convert enum value with null JSON representation to String. '
        'This usually happens for \$unknown or @JsonValue(null) entries.',
      );
    }
    return value as String;
  }

  @override
  String toString() => json?.toString() ?? super.toString();
}
