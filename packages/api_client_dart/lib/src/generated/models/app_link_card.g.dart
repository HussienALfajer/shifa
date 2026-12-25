// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'app_link_card.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

AppLinkCard _$AppLinkCardFromJson(Map<String, dynamic> json) => AppLinkCard(
  appQr: json['appQr'] as String?,
  attempt: json['attempt'] == null
      ? null
      : AppLinkAttempt.fromJson(json['attempt'] as Map<String, dynamic>),
  items: (json['items'] as List<dynamic>)
      .map((e) => AppLink.fromJson(e as Map<String, dynamic>))
      .toList(),
  mergedFrom: (json['mergedFrom'] as num?)?.toInt(),
  provenPhone: json['provenPhone'] as String?,
  turned18On: json['turned18On'] as String?,
);

Map<String, dynamic> _$AppLinkCardToJson(AppLinkCard instance) =>
    <String, dynamic>{
      'appQr': instance.appQr,
      'attempt': instance.attempt,
      'items': instance.items,
      'mergedFrom': instance.mergedFrom,
      'provenPhone': instance.provenPhone,
      'turned18On': instance.turned18On,
    };
