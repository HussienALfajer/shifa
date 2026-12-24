// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'opt_in_invite.g.dart';

@JsonSerializable()
class OptInInvite {
  const OptInInvite({
    required this.keyword,
    required this.link,
    required this.phone,
  });

  factory OptInInvite.fromJson(Map<String, Object?> json) =>
      _$OptInInviteFromJson(json);

  final String keyword;
  final String link;
  final String phone;

  Map<String, Object?> toJson() => _$OptInInviteToJson(this);
}
