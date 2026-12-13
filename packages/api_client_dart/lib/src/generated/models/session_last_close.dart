// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'money.dart';

part 'session_last_close.g.dart';

@JsonSerializable()
class SessionLastClose {
  const SessionLastClose({
    required this.at,
    required this.counted,
    required this.sessionId,
  });

  factory SessionLastClose.fromJson(Map<String, Object?> json) =>
      _$SessionLastCloseFromJson(json);

  final DateTime at;
  final List<Money> counted;
  final String sessionId;

  Map<String, Object?> toJson() => _$SessionLastCloseToJson(this);
}
