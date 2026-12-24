// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'public_type_list.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PublicTypeList _$PublicTypeListFromJson(Map<String, dynamic> json) =>
    PublicTypeList(
      items: (json['items'] as List<dynamic>)
          .map((e) => PublicType.fromJson(e as Map<String, dynamic>))
          .toList(),
    );

Map<String, dynamic> _$PublicTypeListToJson(PublicTypeList instance) =>
    <String, dynamic>{'items': instance.items};
