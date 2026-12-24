// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'phone_claim_find.g.dart';

@JsonSerializable()
class PhoneClaimFind {
  const PhoneClaimFind({required this.code});

  factory PhoneClaimFind.fromJson(Map<String, Object?> json) =>
      _$PhoneClaimFindFromJson(json);

  final String code;

  Map<String, Object?> toJson() => _$PhoneClaimFindToJson(this);
}
