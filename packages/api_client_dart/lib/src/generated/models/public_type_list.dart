// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'public_type.dart';

part 'public_type_list.g.dart';

@JsonSerializable()
class PublicTypeList {
  const PublicTypeList({required this.items});

  factory PublicTypeList.fromJson(Map<String, Object?> json) =>
      _$PublicTypeListFromJson(json);

  final List<PublicType> items;

  Map<String, Object?> toJson() => _$PublicTypeListToJson(this);
}
