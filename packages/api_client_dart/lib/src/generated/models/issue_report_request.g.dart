// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'issue_report_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

IssueReportRequest _$IssueReportRequestFromJson(Map<String, dynamic> json) =>
    IssueReportRequest(
      commandId: json['commandId'] as String,
      expectVersion: (json['expectVersion'] as num).toInt(),
      signing: $enumDecode(_$SigningChoiceEnumMap, json['signing']),
      seen: json['seen'] == null
          ? null
          : SeenAllergies.fromJson(json['seen'] as Map<String, dynamic>),
    );

Map<String, dynamic> _$IssueReportRequestToJson(IssueReportRequest instance) =>
    <String, dynamic>{
      'commandId': instance.commandId,
      'expectVersion': instance.expectVersion,
      'seen': ?instance.seen,
      'signing': instance.signing,
    };

const _$SigningChoiceEnumMap = {
  SigningChoice.hand: 'hand',
  SigningChoice.image: 'image',
};
