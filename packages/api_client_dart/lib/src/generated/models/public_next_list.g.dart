// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'public_next_list.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PublicNextList _$PublicNextListFromJson(Map<String, dynamic> json) =>
    PublicNextList(
      doctors: (json['doctors'] as List<dynamic>)
          .map((e) => PublicNextItem.fromJson(e as Map<String, dynamic>))
          .toList(),
    );

Map<String, dynamic> _$PublicNextListToJson(PublicNextList instance) =>
    <String, dynamic>{'doctors': instance.doctors};
