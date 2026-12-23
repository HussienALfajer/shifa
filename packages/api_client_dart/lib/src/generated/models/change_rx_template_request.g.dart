// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'change_rx_template_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ChangeRxTemplateRequest _$ChangeRxTemplateRequestFromJson(
  Map<String, dynamic> json,
) => ChangeRxTemplateRequest(
  expectVersion: (json['expectVersion'] as num).toInt(),
  lines: (json['lines'] as List<dynamic>)
      .map((e) => RxTemplateLineInput.fromJson(e as Map<String, dynamic>))
      .toList(),
  name: json['name'] as String,
);

Map<String, dynamic> _$ChangeRxTemplateRequestToJson(
  ChangeRxTemplateRequest instance,
) => <String, dynamic>{
  'expectVersion': instance.expectVersion,
  'lines': instance.lines,
  'name': instance.name,
};
