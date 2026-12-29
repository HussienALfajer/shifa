// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'issue_teeth_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

IssueTeethRequest _$IssueTeethRequestFromJson(Map<String, dynamic> json) =>
    IssueTeethRequest(
      branchId: json['branchId'] as String,
      commandId: json['commandId'] as String,
      day: json['day'] as String,
      signing: $enumDecode(_$SigningChoiceEnumMap, json['signing']),
      versions: (json['versions'] as List<dynamic>)
          .map((e) => ToothVersion.fromJson(e as Map<String, dynamic>))
          .toList(),
    );

Map<String, dynamic> _$IssueTeethRequestToJson(IssueTeethRequest instance) =>
    <String, dynamic>{
      'branchId': instance.branchId,
      'commandId': instance.commandId,
      'day': instance.day,
      'signing': instance.signing,
      'versions': instance.versions,
    };

const _$SigningChoiceEnumMap = {
  SigningChoice.hand: 'hand',
  SigningChoice.image: 'image',
};
