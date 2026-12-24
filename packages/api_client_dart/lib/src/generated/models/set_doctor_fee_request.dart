// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'set_doctor_fee_request.g.dart';

@JsonSerializable()
class SetDoctorFeeRequest {
  const SetDoctorFeeRequest({
    required this.commandId,
    required this.expectVersion,
    required this.serviceId,
  });

  factory SetDoctorFeeRequest.fromJson(Map<String, Object?> json) =>
      _$SetDoctorFeeRequestFromJson(json);

  final String commandId;
  final int expectVersion;
  @JsonKey(includeIfNull: true)
  final String? serviceId;

  Map<String, Object?> toJson() => _$SetDoctorFeeRequestToJson(this);
}
