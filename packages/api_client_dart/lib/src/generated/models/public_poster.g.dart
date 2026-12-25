// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'public_poster.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PublicPoster _$PublicPosterFromJson(Map<String, dynamic> json) => PublicPoster(
  address: json['address'] as String,
  clinicName: json['clinicName'] as String,
  doctors: (json['doctors'] as List<dynamic>)
      .map((e) => PosterDoctor.fromJson(e as Map<String, dynamic>))
      .toList(),
  phone: json['phone'] as String?,
  site: json['site'] as PublicSiteOrigin,
);

Map<String, dynamic> _$PublicPosterToJson(PublicPoster instance) =>
    <String, dynamic>{
      'address': instance.address,
      'clinicName': instance.clinicName,
      'doctors': instance.doctors,
      'phone': instance.phone,
      'site': instance.site,
    };
