// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'start_consent_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

StartConsentRequest _$StartConsentRequestFromJson(Map<String, dynamic> json) =>
    StartConsentRequest(
      commandId: json['commandId'] as String,
      kind: $enumDecode(_$ConsentKindEnumMap, json['kind']),
      line: json['line'] as String?,
      planItemIds: (json['planItemIds'] as List<dynamic>)
          .map((e) => e as String)
          .toList(),
      recordIds: (json['recordIds'] as List<dynamic>)
          .map((e) => e as String)
          .toList(),
      ownPaper: json['ownPaper'] as bool? ?? false,
    );

Map<String, dynamic> _$StartConsentRequestToJson(
  StartConsentRequest instance,
) => <String, dynamic>{
  'commandId': instance.commandId,
  'kind': instance.kind,
  'line': instance.line,
  'ownPaper': instance.ownPaper,
  'planItemIds': instance.planItemIds,
  'recordIds': instance.recordIds,
};

const _$ConsentKindEnumMap = {
  ConsentKind.general: 'general',
  ConsentKind.extraction: 'extraction',
  ConsentKind.rootCanal: 'root_canal',
  ConsentKind.implant: 'implant',
  ConsentKind.orthodontics: 'orthodontics',
  ConsentKind.whitening: 'whitening',
};
