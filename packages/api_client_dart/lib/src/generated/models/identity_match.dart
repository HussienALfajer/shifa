// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'identity_match.g.dart';

@JsonSerializable()
class IdentityMatch {
  const IdentityMatch({required this.match});

  factory IdentityMatch.fromJson(Map<String, Object?> json) =>
      _$IdentityMatchFromJson(json);

  final bool match;

  Map<String, Object?> toJson() => _$IdentityMatchToJson(this);
}
