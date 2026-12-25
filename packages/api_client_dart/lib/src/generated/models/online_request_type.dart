// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'online_request_type.g.dart';

@JsonSerializable()
class OnlineRequestType {
  const OnlineRequestType({required this.id, required this.name});

  factory OnlineRequestType.fromJson(Map<String, Object?> json) =>
      _$OnlineRequestTypeFromJson(json);

  final String id;
  final String name;

  Map<String, Object?> toJson() => _$OnlineRequestTypeToJson(this);
}
