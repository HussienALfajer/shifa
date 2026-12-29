// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'pick_treatments_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PickTreatmentsRequest _$PickTreatmentsRequestFromJson(
  Map<String, dynamic> json,
) => PickTreatmentsRequest(
  commandId: json['commandId'] as String,
  picks: (json['picks'] as List<dynamic>)
      .map((e) => TreatmentPick.fromJson(e as Map<String, dynamic>))
      .toList(),
);

Map<String, dynamic> _$PickTreatmentsRequestToJson(
  PickTreatmentsRequest instance,
) => <String, dynamic>{
  'commandId': instance.commandId,
  'picks': instance.picks,
};
