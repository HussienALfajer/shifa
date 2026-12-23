// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'add_prescription_request.g.dart';

@JsonSerializable()
class AddPrescriptionRequest {
  const AddPrescriptionRequest({required this.commandId});

  factory AddPrescriptionRequest.fromJson(Map<String, Object?> json) =>
      _$AddPrescriptionRequestFromJson(json);

  final String commandId;

  Map<String, Object?> toJson() => _$AddPrescriptionRequestToJson(this);
}
