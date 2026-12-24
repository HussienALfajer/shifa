// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

@JsonEnum()
enum PublicPageCheckKey {
  @JsonValue('doctor_ready')
  doctorReady('doctor_ready'),
  @JsonValue('branch_address')
  branchAddress('branch_address'),
  @JsonValue('public_phone')
  publicPhone('public_phone'),
  @JsonValue('schedule')
  schedule('schedule');

  const PublicPageCheckKey(this.json);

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
