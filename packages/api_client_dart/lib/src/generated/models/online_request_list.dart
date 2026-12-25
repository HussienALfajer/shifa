// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'online_request.dart';

part 'online_request_list.g.dart';

@JsonSerializable()
class OnlineRequestList {
  const OnlineRequestList({required this.items, required this.nextCursor});

  factory OnlineRequestList.fromJson(Map<String, Object?> json) =>
      _$OnlineRequestListFromJson(json);

  final List<OnlineRequest> items;
  @JsonKey(includeIfNull: true)
  final String? nextCursor;

  Map<String, Object?> toJson() => _$OnlineRequestListToJson(this);
}
