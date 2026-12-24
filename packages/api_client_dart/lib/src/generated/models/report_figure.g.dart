// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'report_figure.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ReportFigure _$ReportFigureFromJson(Map<String, dynamic> json) => ReportFigure(
  changePct: json['changePct'] as String?,
  key: json['key'] as String,
  own: (json['own'] as List<dynamic>)
      .map((e) => Money.fromJson(e as Map<String, dynamic>))
      .toList(),
  previous: json['previous'] == null
      ? null
      : ReportCell.fromJson(json['previous'] as Map<String, dynamic>),
  rowsKey: json['rowsKey'] as String?,
  value: ReportCell.fromJson(json['value'] as Map<String, dynamic>),
);

Map<String, dynamic> _$ReportFigureToJson(ReportFigure instance) =>
    <String, dynamic>{
      'changePct': instance.changePct,
      'key': instance.key,
      'own': instance.own,
      'previous': instance.previous,
      'rowsKey': instance.rowsKey,
      'value': instance.value,
    };
