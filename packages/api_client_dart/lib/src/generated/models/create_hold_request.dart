// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'hold_queue.dart';

part 'create_hold_request.g.dart';

@JsonSerializable()
class CreateHoldRequest {
  const CreateHoldRequest({
    required this.address,
    required this.doctorSlug,
    required this.typeId,
    this.branch,
    this.queue,
    this.startsAt,
  });

  factory CreateHoldRequest.fromJson(Map<String, Object?> json) =>
      _$CreateHoldRequestFromJson(json);

  final String address;
  @JsonKey(includeIfNull: false)
  final String? branch;
  final String doctorSlug;
  @JsonKey(includeIfNull: false)
  final HoldQueue? queue;
  @JsonKey(includeIfNull: false)
  final DateTime? startsAt;
  final String typeId;

  Map<String, Object?> toJson() => _$CreateHoldRequestToJson(this);
}
