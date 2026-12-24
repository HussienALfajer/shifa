// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'check_place_request.g.dart';

@JsonSerializable()
class CheckPlaceRequest {
  const CheckPlaceRequest({
    required this.commandId,
    required this.expectVersion,
    required this.ok,
    this.note,
  });

  factory CheckPlaceRequest.fromJson(Map<String, Object?> json) =>
      _$CheckPlaceRequestFromJson(json);

  final String commandId;
  final int expectVersion;
  @JsonKey(includeIfNull: false)
  final String? note;
  final bool ok;

  Map<String, Object?> toJson() => _$CheckPlaceRequestToJson(this);
}
