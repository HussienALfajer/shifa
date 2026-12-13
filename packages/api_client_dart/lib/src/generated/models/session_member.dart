// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'session_member.g.dart';

@JsonSerializable()
class SessionMember {
  const SessionMember({required this.memberId, required this.name});

  factory SessionMember.fromJson(Map<String, Object?> json) =>
      _$SessionMemberFromJson(json);

  final String memberId;
  @JsonKey(includeIfNull: true)
  final String? name;

  Map<String, Object?> toJson() => _$SessionMemberToJson(this);
}
