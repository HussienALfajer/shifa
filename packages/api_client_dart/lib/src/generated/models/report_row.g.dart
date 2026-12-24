// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'report_row.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ReportRow _$ReportRowFromJson(Map<String, dynamic> json) => ReportRow(
  at: DateTime.parse(json['at'] as String),
  cells: (json['cells'] as List<dynamic>)
      .map((e) => ReportCell.fromJson(e as Map<String, dynamic>))
      .toList(),
  id: json['id'] as String,
  installment: json['installment'] == null
      ? null
      : ReportInstallment.fromJson(json['installment'] as Map<String, dynamic>),
  link: json['link'] == null
      ? null
      : ReportLink.fromJson(json['link'] as Map<String, dynamic>),
  own: json['own'] == null
      ? null
      : Money.fromJson(json['own'] as Map<String, dynamic>),
);

Map<String, dynamic> _$ReportRowToJson(ReportRow instance) => <String, dynamic>{
  'at': instance.at.toIso8601String(),
  'cells': instance.cells,
  'id': instance.id,
  'installment': instance.installment,
  'link': instance.link,
  'own': instance.own,
};
