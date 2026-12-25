// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'app_link_mismatch.dart';

part 'app_link_attempt.g.dart';

@JsonSerializable()
class AppLinkAttempt {
  const AppLinkAttempt({
    required this.at,
    required this.id,
    required this.mismatch,
    required this.phoneTail,
    required this.samePhone,
  });

  factory AppLinkAttempt.fromJson(Map<String, Object?> json) =>
      _$AppLinkAttemptFromJson(json);

  final DateTime at;
  final String id;
  final AppLinkMismatch mismatch;
  final String phoneTail;
  final bool samePhone;

  Map<String, Object?> toJson() => _$AppLinkAttemptToJson(this);
}
