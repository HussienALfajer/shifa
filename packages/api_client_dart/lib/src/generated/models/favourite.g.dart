// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'favourite.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

Favourite _$FavouriteFromJson(Map<String, dynamic> json) => Favourite(
  address: json['address'] as String,
  clinicName: json['clinicName'] as String,
  doctor: json['doctor'] == null
      ? null
      : FoundDoctor.fromJson(json['doctor'] as Map<String, dynamic>),
  doctorName: json['doctorName'] as String,
  slug: json['slug'] as String,
);

Map<String, dynamic> _$FavouriteToJson(Favourite instance) => <String, dynamic>{
  'address': instance.address,
  'clinicName': instance.clinicName,
  'doctor': instance.doctor,
  'doctorName': instance.doctorName,
  'slug': instance.slug,
};
