// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'branch_print.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

BranchPrint _$BranchPrintFromJson(Map<String, dynamic> json) => BranchPrint(
  footer: json['footer'] as String?,
  id: json['id'] as String,
  name: json['name'] as String,
  secondLine: json['secondLine'] as String?,
);

Map<String, dynamic> _$BranchPrintToJson(BranchPrint instance) =>
    <String, dynamic>{
      'footer': instance.footer,
      'id': instance.id,
      'name': instance.name,
      'secondLine': instance.secondLine,
    };
