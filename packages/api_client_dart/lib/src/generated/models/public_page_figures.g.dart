// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'public_page_figures.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PublicPageFigures _$PublicPageFiguresFromJson(Map<String, dynamic> json) =>
    PublicPageFigures(
      booked: (json['booked'] as num).toInt(),
      cancelledByPatient: (json['cancelledByPatient'] as num).toInt(),
      since: json['since'] == null
          ? null
          : DateTime.parse(json['since'] as String),
      visits: (json['visits'] as num).toInt(),
    );

Map<String, dynamic> _$PublicPageFiguresToJson(PublicPageFigures instance) =>
    <String, dynamic>{
      'booked': instance.booked,
      'cancelledByPatient': instance.cancelledByPatient,
      'since': instance.since?.toIso8601String(),
      'visits': instance.visits,
    };
