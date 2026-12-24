// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'report_group.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ReportGroup _$ReportGroupFromJson(Map<String, dynamic> json) => ReportGroup(
  installment: json['installment'] == null
      ? null
      : ReportInstallment.fromJson(json['installment'] as Map<String, dynamic>),
  key: json['key'] as String,
  label: json['label'] as String?,
  rowsKey: json['rowsKey'] as String?,
  values: (json['values'] as List<dynamic>)
      .map((e) => ReportCell.fromJson(e as Map<String, dynamic>))
      .toList(),
);

Map<String, dynamic> _$ReportGroupToJson(ReportGroup instance) =>
    <String, dynamic>{
      'installment': instance.installment,
      'key': instance.key,
      'label': instance.label,
      'rowsKey': instance.rowsKey,
      'values': instance.values,
    };
