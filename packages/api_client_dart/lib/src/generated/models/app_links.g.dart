// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'app_links.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

AppLinks _$AppLinksFromJson(Map<String, dynamic> json) => AppLinks(
  card: json['card'] == null
      ? null
      : AppLinkCard.fromJson(json['card'] as Map<String, dynamic>),
  count: (json['count'] as num?)?.toInt(),
  linked: json['linked'] as bool,
);

Map<String, dynamic> _$AppLinksToJson(AppLinks instance) => <String, dynamic>{
  'card': instance.card,
  'count': instance.count,
  'linked': instance.linked,
};
