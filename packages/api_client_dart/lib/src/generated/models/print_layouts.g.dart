// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'print_layouts.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PrintLayouts _$PrintLayoutsFromJson(Map<String, dynamic> json) => PrintLayouts(
  prescription: PrintLayout.fromJson(
    json['prescription'] as Map<String, dynamic>,
  ),
  report: PrintLayout.fromJson(json['report'] as Map<String, dynamic>),
);

Map<String, dynamic> _$PrintLayoutsToJson(PrintLayouts instance) =>
    <String, dynamic>{
      'prescription': instance.prescription,
      'report': instance.report,
    };
