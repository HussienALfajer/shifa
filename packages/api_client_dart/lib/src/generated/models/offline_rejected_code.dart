// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

@JsonEnum()
enum OfflineRejectedCode {
  @JsonValue('validation_failed')
  validationFailed('validation_failed'),
  @JsonValue('forbidden')
  forbidden('forbidden'),
  @JsonValue('not_found')
  notFound('not_found'),
  @JsonValue('command_id_taken')
  commandIdTaken('command_id_taken'),
  @JsonValue('depends_on_failed')
  dependsOnFailed('depends_on_failed'),
  @JsonValue('too_old')
  tooOld('too_old'),
  @JsonValue('server_error')
  serverError('server_error'),
  @JsonValue('discount_above_limit')
  discountAboveLimit('discount_above_limit'),
  @JsonValue('no_session')
  noSession('no_session'),
  @JsonValue('rate_unknown')
  rateUnknown('rate_unknown');

  const OfflineRejectedCode(this.json);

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
