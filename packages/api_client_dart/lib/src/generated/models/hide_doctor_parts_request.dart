// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'hide_doctor_parts_request.g.dart';

@JsonSerializable()
class HideDoctorPartsRequest {
  const HideDoctorPartsRequest({
    required this.commandId,
    required this.expectVersion,
    required this.photo,
    required this.text,
  });

  factory HideDoctorPartsRequest.fromJson(Map<String, Object?> json) =>
      _$HideDoctorPartsRequestFromJson(json);

  final String commandId;
  final int expectVersion;
  final bool photo;
  final bool text;

  Map<String, Object?> toJson() => _$HideDoctorPartsRequestToJson(this);
}
