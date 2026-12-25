// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'app_linked_by.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

AppLinkedBy _$AppLinkedByFromJson(Map<String, dynamic> json) => AppLinkedBy(
  how: $enumDecode(_$AppLinkByEnumMap, json['how']),
  name: json['name'] as String?,
);

Map<String, dynamic> _$AppLinkedByToJson(AppLinkedBy instance) =>
    <String, dynamic>{'how': instance.how, 'name': instance.name};

const _$AppLinkByEnumMap = {AppLinkBy.self: 'self', AppLinkBy.staff: 'staff'};
