// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'end_app_link.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

EndAppLink _$EndAppLinkFromJson(Map<String, dynamic> json) => EndAppLink(
  commandId: json['commandId'] as String,
  expectVersion: (json['expectVersion'] as num).toInt(),
  reason: $enumDecode(_$AppLinkEndReasonEnumMap, json['reason']),
);

Map<String, dynamic> _$EndAppLinkToJson(EndAppLink instance) =>
    <String, dynamic>{
      'commandId': instance.commandId,
      'expectVersion': instance.expectVersion,
      'reason': instance.reason,
    };

const _$AppLinkEndReasonEnumMap = {
  AppLinkEndReason.patientAsked: 'patient_asked',
  AppLinkEndReason.phoneNotTheirs: 'phone_not_theirs',
  AppLinkEndReason.byMistake: 'by_mistake',
};
