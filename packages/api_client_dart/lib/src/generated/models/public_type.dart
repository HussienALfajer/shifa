// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'fee.dart';
import 'type_hint.dart';

part 'public_type.g.dart';

@JsonSerializable()
class PublicType {
  const PublicType({
    required this.bring,
    required this.fee,
    required this.hint,
    required this.id,
    required this.minutes,
    required this.name,
  });

  factory PublicType.fromJson(Map<String, Object?> json) =>
      _$PublicTypeFromJson(json);

  @JsonKey(includeIfNull: true)
  final String? bring;
  final Fee fee;
  @JsonKey(includeIfNull: true)
  final TypeHint? hint;
  final String id;
  final int minutes;
  final String name;

  Map<String, Object?> toJson() => _$PublicTypeToJson(this);
}
