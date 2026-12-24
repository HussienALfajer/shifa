// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'add_rx_template_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

AddRxTemplateRequest _$AddRxTemplateRequestFromJson(
  Map<String, dynamic> json,
) => AddRxTemplateRequest(
  commandId: json['commandId'] as String,
  lines: (json['lines'] as List<dynamic>)
      .map((e) => RxTemplateLineInput.fromJson(e as Map<String, dynamic>))
      .toList(),
  name: json['name'] as String,
);

Map<String, dynamic> _$AddRxTemplateRequestToJson(
  AddRxTemplateRequest instance,
) => <String, dynamic>{
  'commandId': instance.commandId,
  'lines': instance.lines,
  'name': instance.name,
};
