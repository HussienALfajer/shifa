// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'treatment_pick.dart';

part 'pick_treatments_request.g.dart';

@JsonSerializable()
class PickTreatmentsRequest {
  const PickTreatmentsRequest({required this.commandId, required this.picks});

  factory PickTreatmentsRequest.fromJson(Map<String, Object?> json) =>
      _$PickTreatmentsRequestFromJson(json);

  final String commandId;
  final List<TreatmentPick> picks;

  Map<String, Object?> toJson() => _$PickTreatmentsRequestToJson(this);
}
